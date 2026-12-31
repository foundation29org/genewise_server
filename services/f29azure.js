'use strict'

const config = require('../config')
const storage = require("@azure/storage-blob")
const insights = require('../services/insights')
const accountname = config.BLOB.NAMEBLOB;
const key = config.BLOB.KEY;
const sharedKeyCredentialGenomics = new storage.StorageSharedKeyCredential(accountname, key);
const blobServiceClientGenomics = new storage.BlobServiceClient(
  `https://${accountname}.blob.core.windows.net`,
  sharedKeyCredentialGenomics
);

async function deleteContainer(containerName) {
  const containerClient = await blobServiceClientGenomics.getContainerClient(containerName);
  containerClient.delete();
}

async function createContainers(containerName) {
  const containerClient = blobServiceClientGenomics.getContainerClient(containerName);
  const createContainerResponse = await containerClient.createIfNotExists();
  return Boolean(createContainerResponse.succeeded);
}

async function checkBlobExists(containerName, blobName) {
  const containerClient = blobServiceClientGenomics.getContainerClient(containerName);
  return containerClient.getBlobClient(blobName).exists();
}

// A failure rejects, so the caller can answer. Inside new Promise(async ...) it stopped the server.
async function createBlob(containerName, url, data) {
  const containerClient = blobServiceClientGenomics.getContainerClient(containerName);
  if (!(await containerClient.exists())) {
    await createContainers(containerName);
  }
  await containerClient.getBlockBlobClient(url).upload(data, data.length);
  return true;
}

async function createBlobSimple(containerName, url, data) {
  try {
    const containerClient = blobServiceClientGenomics.getContainerClient(containerName);
    const haveContainer = await containerClient.exists();
    if (!haveContainer) {
      await createContainers(containerName);
    }
    const content = JSON.stringify(data);
    const blockBlobClient = containerClient.getBlockBlobClient(url);
    await blockBlobClient.upload(content, Buffer.byteLength(content));
    return true;
  } catch (error) {
    insights.error(error);
    console.log(error);
    return false;
  }
}


async function deleteBlobsInFolder(containerName, blobName) {
  return new Promise(async function (resolve, reject) {
    const folderName = blobName.substr(0, blobName.lastIndexOf('/') )
    const containerClient = blobServiceClientGenomics.getContainerClient(containerName);
    const blobsInFolder = containerClient.listBlobsFlat({ prefix: folderName });
  
    const deletePromises = [];
  
    for await (const blob of blobsInFolder) {
      deletePromises.push(deleteBlob(containerName, blob.name));
    }

    //delete summary files
    const blobsInFolder2 = containerClient.listBlobsFlat({ prefix: 'raitofile/summary' });
    for await (const blob2 of blobsInFolder2) {
      deletePromises.push(deleteBlob(containerName, blob2.name));
    }
  
    Promise.all(deletePromises)
      .then((data) => {
        console.log("All blobs in folder deleted");
        resolve(true);
      })
      .catch((err) => {
        resolve(false);
      });
    });
}

async function deleteBlob(containerName, blobName) {
  try {
    const containerClient = blobServiceClientGenomics.getContainerClient(containerName);
    const blobClient = containerClient.getBlobClient(blobName);
    await blobClient.deleteIfExists();
    return true;
  } catch (error) {
    return false;
  }
}

async function downloadBlob(containerName, blobName) {
  const containerClient = blobServiceClientGenomics.getContainerClient(containerName);
  const blobClient = containerClient.getBlobClient(blobName);
  // Get blob content from position 0 to the end
  // In Node.js, get downloaded data by accessing downloadBlockBlobResponse.readableStreamBody
  const downloadBlockBlobResponse = await blobClient.download();
  const downloaded = (
    await streamToBuffer(downloadBlockBlobResponse.readableStreamBody)
  ).toString();
  return downloaded;
}

async function listContainerFiles(containerName) {
  const containerClient = blobServiceClientGenomics.getContainerClient(containerName);
  const files = [];
  for await (const blob of containerClient.listBlobsFlat()) {
    files.push(blob.name);
  }
  return files;
}

async function streamToBuffer(readableStream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    readableStream.on("data", (data) => {
      chunks.push(data instanceof Buffer ? data : Buffer.from(data));
    });
    readableStream.on("end", () => {
      resolve(Buffer.concat(chunks));
    });
    readableStream.on("error", reject);
  });
}

function getAzureBlobSasTokenWithContainer(req, res) {
  var containerName = req.params.containerName;

  var startDate = new Date();
  var expiryDate = new Date();
  startDate.setTime(startDate.getTime() - 5 * 60 * 1000);
  expiryDate.setTime(expiryDate.getTime() + 24 * 60 * 60 * 1000);

  var containerSAS = storage.generateBlobSASQueryParameters({
    expiresOn: expiryDate,
    permissions: storage.ContainerSASPermissions.parse("rlc"),//rwdlac
    protocol: storage.SASProtocol.Https,
    containerName: containerName,
    startsOn: startDate,
    version: "2017-11-09"

  }, sharedKeyCredentialGenomics).toString();
  res.status(200).send({ containerSAS: containerSAS })
}

function getOpenAzureBlobSasToken(req, res) {
  var containerName = (req.params.patientId).substr(1);

  var startDate = new Date();
  var expiryDate = new Date();
  startDate.setTime(startDate.getTime() - 5 * 60 * 1000);
  expiryDate.setTime(expiryDate.getTime() + 24 * 60 * 60 * 1000);

  var containerSAS = storage.generateBlobSASQueryParameters({
    expiresOn: expiryDate,
    permissions: storage.ContainerSASPermissions.parse("rlc"),//rwdlac
    protocol: storage.SASProtocol.Https,
    containerName: containerName,
    startsOn: startDate,
    version: "2017-11-09"

  }, sharedKeyCredentialGenomics).toString();
  res.status(200).send({ containerSAS: containerSAS })
}

module.exports = {
  deleteContainer,
  createContainers,
  checkBlobExists,
  createBlob,
  createBlobSimple,
  deleteBlobsInFolder,
  deleteBlob,
  downloadBlob,
  listContainerFiles,
  getAzureBlobSasTokenWithContainer,
  getOpenAzureBlobSasToken
}
